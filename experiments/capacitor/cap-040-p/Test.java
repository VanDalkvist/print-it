import java.io.*;
import java.nio.file.*;
import java.util.Arrays;

public class Test {
    interface Check { void run() throws Exception; }
    static void reject(Class<? extends Exception> type, Check check) throws Exception {
        try { check.run(); } catch (Exception e) { if (type.isInstance(e)) return; throw e; }
        throw new AssertionError("expected " + type);
    }
    static void require(boolean b) { if (!b) throw new AssertionError(); }
    public static void main(String[] args) throws Exception {
        byte[] actual = Files.readAllBytes(Path.of(args[0]));
        PdfCopy copy = new PdfCopy(actual);
        byte[] expected = actual.clone(); actual[0] = 0;
        for (int i = 0; i < 2; i++) {
            ByteArrayOutputStream dst = new ByteArrayOutputStream();
            copy.write(dst, () -> false); require(Arrays.equals(expected, dst.toByteArray()));
        }
        System.out.println("PASS exact frozen PDF and repeated writes");
        ByteArrayOutputStream dst = new ByteArrayOutputStream();
        reject(InterruptedIOException.class, () -> copy.write(dst, () -> true)); require(dst.size() == 0);
        System.out.println("PASS cancellation before write");
        PdfCopy large = new PdfCopy(new byte[20000]);
        reject(InterruptedIOException.class, () -> large.write(dst, () -> dst.size() >= 8192)); require(dst.size() == 8192);
        System.out.println("PASS partial write cancelled (no success)");
        reject(IOException.class, () -> copy.write(new OutputStream() { public void write(int b) throws IOException { throw new IOException("fixture"); }}, () -> false));
        System.out.println("PASS destination failure propagated");
        reject(IllegalArgumentException.class, () -> new PdfCopy(new byte[0]));
        reject(IllegalArgumentException.class, () -> new PdfCopy(new byte[PdfCopy.LIMIT + 1]));
        System.out.println("PASS size bounds");
    }
}
