/** Prints nested, suppressed and multi-line-message exceptions to stdout exactly as Throwable.printStackTrace does. */
public class StackTraces {
    static class AppException extends RuntimeException {
        AppException(String message, Throwable cause) { super(message, cause); }
    }

    static class Resource implements AutoCloseable {
        final String name;
        Resource(String name) { this.name = name; }
        public void close() { throw new IllegalStateException("Failed to close " + name); }
    }

    static void level3() { throw new java.io.UncheckedIOException(new java.io.IOException("Connection reset by peer")); }

    static void level2() {
        try { level3(); } catch (RuntimeException e) { throw new AppException("Repository lookup failed", e); }
    }

    static void level1() {
        try { level2(); } catch (RuntimeException e) { throw new AppException("Service call failed", e); }
    }

    static void suppressed() {
        try (Resource a = new Resource("first"); Resource b = new Resource("second")) {
            throw new IllegalArgumentException("Body failed");
        }
    }

    static void multiLine() {
        throw new AppException("Validation failed:\n  - name must not be blank\n  - age must be positive\nSee the documentation.", null);
    }

    public static void main(String[] args) {
        Runnable[] cases = { StackTraces::level1, StackTraces::suppressed, StackTraces::multiLine };
        for (Runnable c : cases) {
            try { c.run(); } catch (Throwable t) { t.printStackTrace(System.out); }
            System.out.println();
        }
    }
}
