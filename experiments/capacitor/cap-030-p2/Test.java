import java.io.*;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicInteger;

public class Test {
    interface Check { void run() throws Exception; }
    static void reject(Class<? extends Exception> type, Check check) throws Exception {
        try { check.run(); } catch (Exception e) { if (type.isInstance(e)) return; throw e; }
        throw new AssertionError("expected " + type);
    }
    static void require(boolean b) { if (!b) throw new AssertionError(); }
    public static void main(String[] args) throws Exception {
        byte[] fixture = new byte[8193]; fixture[8192] = 42;
        require(Arrays.equals(fixture, BoundedImageInput.read(new ByteArrayInputStream(fixture), () -> false)));
        System.out.println("PASS exact input bytes");
        require(BoundedImageInput.read(new ByteArrayInputStream(new byte[BoundedImageInput.LIMIT]), () -> false).length == BoundedImageInput.LIMIT);
        System.out.println("PASS exact 20 MiB boundary");
        reject(IOException.class, () -> BoundedImageInput.read(new ByteArrayInputStream(new byte[BoundedImageInput.LIMIT + 1]), () -> false));
        System.out.println("PASS one byte over limit rejected");
        AtomicInteger checks = new AtomicInteger();
        reject(InterruptedIOException.class, () -> BoundedImageInput.read(new ByteArrayInputStream(fixture), () -> checks.incrementAndGet() > 1));
        System.out.println("PASS cancellation during read");
        reject(IOException.class, () -> BoundedImageInput.read(new ByteArrayInputStream(new byte[0]), () -> false));
        reject(IOException.class, () -> BoundedImageInput.read(new InputStream() { public int read() throws IOException { throw new IOException("fixture"); }}, () -> false));
        reject(IOException.class, () -> BoundedImageInput.read(new InputStream() { public int read() { return 0; } public int read(byte[] b,int o,int l) { return 0; }}, () -> false));
        System.out.println("PASS empty, broken and zero-progress streams rejected");
    }
}
