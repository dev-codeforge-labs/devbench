package demo;

import java.io.IOException;
import java.io.Serializable;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;

/** Generics, constants of every width, nested, inner, local and anonymous classes, lambdas. */
public class Sample<T extends Comparable<T>> implements Serializable, Runnable {
    public static final long BIG = 1234567890123L;
    public static final double RATIO = 2.718281828459045;
    public static final float HALF = 0.5f;
    public static final int ANSWER = 42;
    public static final String GREETING = "héllo € \u0000 world";

    private static final long serialVersionUID = 1L;

    protected transient volatile int counter;
    final List<T> items = new ArrayList<>();
    int[][] matrix;

    /** Static nested class. */
    public static class Nested {
        public String name;
    }

    /** Inner class bound to an instance. */
    class Inner {
        int size() {
            return items.size();
        }
    }

    @Override
    public synchronized void run() {
        Runnable anonymous = new Runnable() {
            @Override
            public void run() {
                counter++;
            }
        };
        anonymous.run();
    }

    public <R> List<R> map(Function<? super T, ? extends R> mapper) {
        class Collector {
            final List<R> result = new ArrayList<>();
        }
        Collector collector = new Collector();
        items.forEach(item -> collector.result.add(mapper.apply(item)));
        return collector.result;
    }

    public static String[] join(int[] numbers, String... parts) throws IOException {
        Function<String, Integer> length = String::length;
        if (numbers.length > length.apply(GREETING)) {
            throw new IOException("too many numbers");
        }
        return parts;
    }

    @Deprecated
    public native void legacy(long first, double second, Object[] rest);
}
