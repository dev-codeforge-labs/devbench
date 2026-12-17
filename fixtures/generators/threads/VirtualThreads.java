import java.util.concurrent.locks.LockSupport;

/** JDK 21+: mounted, parked and pinned (synchronized + sleep) virtual threads. */
public class VirtualThreads {
    static final Object MONITOR = new Object();

    public static void main(String[] args) throws Exception {
        for (int i = 1; i <= 3; i++) {
            Thread.ofVirtual().name("virtual-parked-" + i).start(() -> { while (true) LockSupport.park(); });
        }
        for (int i = 1; i <= 2; i++) {
            Thread.ofVirtual().name("virtual-pinned-" + i).start(() -> {
                synchronized (new Object()) { try { Thread.sleep(600_000); } catch (InterruptedException e) { } }
            });
        }
        Thread.ofVirtual().name("virtual-busy").start(() -> { long x = 0; while (true) { x++; if (x == -1) System.out.print(""); } });
        Thread.sleep(1000);
        System.out.println("READY");
        System.out.flush();
        Thread.sleep(600_000);
    }
}
