package demo;

/** An enum with a constructor, a field and a switch. */
public enum Color {
    RED(0xff0000),
    GREEN(0x00ff00),
    BLUE(0x0000ff);

    private final int rgb;

    Color(int rgb) {
        this.rgb = rgb;
    }

    public int rgb() {
        return rgb;
    }

    public Color next() {
        switch (this) {
            case RED:
                return GREEN;
            case GREEN:
                return BLUE;
            default:
                return RED;
        }
    }
}
