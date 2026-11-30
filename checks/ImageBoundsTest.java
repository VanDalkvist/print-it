package app.printit;
import java.util.Arrays;
final class ImageBoundsTest {
    static void check(int[] actual, int... expected) {
        if (!Arrays.equals(actual, expected)) throw new AssertionError(Arrays.toString(actual));
    }
    public static void main(String[] args) {
        check(ImageBounds.fit(6000, 4000, 3500), 3500, 2333);
        check(ImageBounds.fit(4000, 6000, 3500), 2333, 3500);
        check(ImageBounds.fit(640, 480, 3500), 640, 480);
        check(ImageBounds.fit(1, 100000, 3500), 1, 3500);
        try { ImageBounds.fit(0, 10, 3500); throw new AssertionError("invalid width accepted"); }
        catch (IllegalArgumentException expected) { }
        System.out.println("5 checks passed");
    }
}
