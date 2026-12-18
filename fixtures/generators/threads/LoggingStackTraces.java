import java.io.IOException;
import java.util.Locale;
import java.util.logging.Level;
import java.util.logging.Logger;
import org.apache.logging.log4j.LogManager;

class LoggingStackTraces {
    static IllegalStateException example() {
        var failure = new IllegalStateException("Outer failure:\ninput rejected\n");
        var cause = new IOException("Inner failure");
        var suppressed = new IllegalArgumentException("Cleanup failure",
                new IllegalStateException("Cleanup cause"));
        suppressed.addSuppressed(new UnsupportedOperationException("Nested cleanup failure"));
        failure.initCause(cause);
        failure.addSuppressed(suppressed);
        cause.initCause(failure);
        failure.setStackTrace(new StackTraceElement[] {
            new StackTraceElement("app", null, null, "demo.Service", "run", "Service.java", 12),
            new StackTraceElement(null, "java.base", "21", "java.lang.Thread", "run", "Thread.java", 833)
        });
        return failure;
    }

    public static void main(String[] args) {
        Locale.setDefault(Locale.US);
        switch (args[0]) {
            case "jul" -> {
                var log = Logger.getLogger(LoggingStackTraces.class.getName());
                log.info("Starting");
                log.log(Level.SEVERE, "Operation failed", example());
                log.warning("Finished");
            }
            case "log4j2" -> {
                var log = LogManager.getLogger(LoggingStackTraces.class);
                log.error("Starting");
                log.error("Operation failed", example());
                log.error("Finished");
            }
            case "java" -> example().printStackTrace(System.out);
            default -> throw new IllegalArgumentException(args[0]);
        }
    }
}
