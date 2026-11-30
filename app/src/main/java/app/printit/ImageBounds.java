package app.printit;
final class ImageBounds {
    static int[] fit(int width, int height, int limit) {
        if (width <= 0 || height <= 0 || limit <= 0) throw new IllegalArgumentException("invalid dimensions");
        double scale = Math.min(1.0, (double) limit / Math.max(width, height));
        return new int[]{Math.max(1, (int) Math.round(width * scale)), Math.max(1, (int) Math.round(height * scale))};
    }
}
