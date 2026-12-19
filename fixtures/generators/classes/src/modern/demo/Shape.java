package demo;

/** A sealed interface with record and non-sealed implementations. */
public sealed interface Shape permits Shape.Circle, Shape.Rectangle, Shape.Freeform {
    double area();

    record Circle(double radius) implements Shape {
        @Override
        public double area() {
            return Math.PI * radius * radius;
        }
    }

    record Rectangle(double width, double height) implements Shape {
        public Rectangle {
            if (width < 0 || height < 0) {
                throw new IllegalArgumentException("negative size");
            }
        }

        @Override
        public double area() {
            return width * height;
        }
    }

    non-sealed class Freeform implements Shape {
        @Override
        public double area() {
            return 0;
        }
    }
}
