import java.util.concurrent.*;
import java.util.concurrent.locks.ReentrantLock;

/** Thread dump scenarios. Java 8 compatible. Prints "READY" once the scenario is in its steady state, then sleeps. */
public class Scenarios {
    static final Object A = new Object();
    static final Object B = new Object();

    public static void main(String[] args) throws Exception {
        String scenario = args[0];
        switch (scenario) {
            case "deadlock-sync": deadlockSync(); break;
            case "deadlock-lock": deadlockLock(); break;
            case "busy-pool": busyPool(); break;
            case "blocking-queue": blockingQueue(); break;
            case "stuck-loop": stuckLoop(); break;
            default: throw new IllegalArgumentException(scenario);
        }
        System.out.println("READY");
        System.out.flush();
        Thread.sleep(600_000);
    }

    static Thread start(String name, Runnable r) {
        Thread t = new Thread(r, name);
        t.setDaemon(true);
        t.start();
        return t;
    }

    static void pause(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    static void deadlockSync() {
        start("deadlock-worker-1", () -> { synchronized (A) { pause(300); synchronized (B) { System.out.println("never"); } } });
        start("deadlock-worker-2", () -> { synchronized (B) { pause(300); synchronized (A) { System.out.println("never"); } } });
        pause(1500);
    }

    static void deadlockLock() {
        final ReentrantLock l1 = new ReentrantLock();
        final ReentrantLock l2 = new ReentrantLock();
        start("lock-worker-1", () -> { l1.lock(); pause(300); l2.lock(); });
        start("lock-worker-2", () -> { l2.lock(); pause(300); l1.lock(); });
        pause(1500);
    }

    static void busyPool() {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(4, 4, 0, TimeUnit.SECONDS, new LinkedBlockingQueue<Runnable>(), r -> {
            Thread t = new Thread(r);
            t.setDaemon(true);
            t.setName("busy-pool-" + t.getId());
            return t;
        });
        for (int i = 0; i < 4; i++) {
            pool.execute(() -> { long x = 0; while (true) { x += System.nanoTime() % 7; if (x == 42) System.out.print(""); } });
        }
        pause(1000);
    }

    static void blockingQueue() {
        final BlockingQueue<String> queue = new LinkedBlockingQueue<>();
        for (int i = 1; i <= 3; i++) {
            start("queue-consumer-" + i, () -> { try { while (true) queue.take(); } catch (InterruptedException e) { } });
        }
        pause(1000);
    }

    static volatile long counter;

    static void stuckLoop() {
        start("stuck-loop", () -> { while (true) { counter++; } });
        pause(1000);
    }
}
