import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Allocation-heavy program used to capture GC logs. It must stay Java 8 source compatible.
 *
 * <p>Arguments: none for a steady run; {@code full} to end by filling the heap, which forces
 * Full GCs.
 */
public final class AllocationWorkload {
    private static final int ITERATIONS = 600_000;
    private static final int CACHE_SLOTS = 12_000;

    /** Keeps the last short-lived object reachable so that the JIT cannot remove allocations. */
    static volatile Object sink;

    public static void main(String[] args) throws InterruptedException {
        Random random = new Random(42);
        byte[][] longLived = new byte[CACHE_SLOTS][];
        byte[][] humongous = new byte[8][];

        for (int i = 0; i < ITERATIONS; i++) {
            sink = new byte[512 + random.nextInt(8 * 1024)];
            if (i % 8 == 0) {
                longLived[random.nextInt(CACHE_SLOTS)] = new byte[2 * 1024 + random.nextInt(12 * 1024)];
            }
            if (i % 2_000 == 0) {
                // Larger than half a G1 region for the heap sizes used here.
                humongous[(i / 2_000) % humongous.length] = new byte[2 * 1024 * 1024];
            }
            if (i % 50_000 == 0) {
                // Leaves concurrent collectors time to run their cycles.
                Thread.sleep(50);
            }
        }

        if (args.length > 0 && "full".equals(args[0])) {
            fillHeap();
        }
        sink = longLived;
    }

    private static void fillHeap() {
        List<byte[]> retained = new ArrayList<byte[]>();
        try {
            while (true) {
                retained.add(new byte[256 * 1024]);
            }
        } catch (OutOfMemoryError expected) {
            retained.clear();
        }
        System.gc();
    }
}
