#!/usr/bin/env bash
# Hosted CI only. Diagnose real acceleration; let the pinned action handle fallback.
set -euo pipefail
if [[ "${GITHUB_ACTIONS:-}" != true || "${RUNNER_OS:-}" != Linux ]]; then
  echo 'This preflight is restricted to GitHub-hosted Linux CI.' >&2
  exit 2
fi
: "${ANDROID_HOME:?Android SDK required}" "${GITHUB_OUTPUT:?GitHub step output required}"
echo '=== CPU virtualization ==='
uname -sm
id
awk '/^flags[[:space:]]*:/ {for (i=1;i<=NF;i++) if ($i=="vmx" || $i=="svm") {print $i; exit}}' /proc/cpuinfo
if [[ ! -c /dev/kvm ]]; then
  if grep -Eq '(^|[[:space:]])vmx([[:space:]]|$)' /proc/cpuinfo; then
    sudo modprobe kvm_intel || echo 'kvm_intel module load failed'
  elif grep -Eq '(^|[[:space:]])svm([[:space:]]|$)' /proc/cpuinfo; then
    sudo modprobe kvm_amd || echo 'kvm_amd module load failed'
  else
    echo 'No VMX/SVM CPU flag found'
  fi
fi
sudo udevadm settle --timeout=10 || echo 'udev settle did not complete'
echo '=== KVM device before access repair ==='
ls -l /dev/kvm || true
if [[ -c /dev/kvm && ( ! -r /dev/kvm || ! -w /dev/kvm ) ]]; then
  # Target the current runner user on this disposable VM only.
  if command -v setfacl >/dev/null; then
    sudo setfacl -m "u:$(id -un):rw" /dev/kvm || echo 'KVM ACL repair failed'
  fi
  if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
    sudo chown "$(id -u)" /dev/kvm && sudo chmod u+rw /dev/kvm || echo 'KVM owner access repair failed'
  fi
fi
echo '=== KVM device after access repair ==='
ls -l /dev/kvm || true
if [[ -c /dev/kvm && -r /dev/kvm && -w /dev/kvm ]]; then access=yes; else access=no; fi
echo "effective_kvm_access=$access"
echo '=== Android emulator acceleration check ==='
if [[ ! -x "$ANDROID_HOME/emulator/emulator" ]]; then
  sdkmanager emulator
fi
check_rc=0
check=$(timeout 30s "$ANDROID_HOME/emulator/emulator" -accel-check 2>&1) || check_rc=$?
printf '%s\n' "$check"
echo "accel_check_exit=$check_rc"
if [[ "$access" == yes && "$check_rc" == 0 ]] && grep -Eiq 'KVM.*(installed and usable|can be used)' <<< "$check"; then
  echo 'mode=hardware'
  echo 'disable_hw_accel=false' >> "$GITHUB_OUTPUT"
else
  echo 'mode=software (bounded fallback)'
  echo 'disable_hw_accel=true' >> "$GITHUB_OUTPUT"
fi
