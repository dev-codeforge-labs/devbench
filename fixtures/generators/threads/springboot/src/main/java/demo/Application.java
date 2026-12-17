package demo;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class Application {
    private static final Logger log = LoggerFactory.getLogger(Application.class);

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    static class OrderException extends RuntimeException {
        OrderException(String message, Throwable cause) { super(message, cause); }
    }

    static void query(int i) {
        try {
            throw new java.sql.SQLException("Connection to db-" + (i % 3) + " refused", "08001", 1042);
        } catch (java.sql.SQLException e) {
            throw new OrderException("Cannot load order " + i, e);
        }
    }

    @Bean
    CommandLineRunner runner() {
        return args -> {
            for (int i = 0; i < 240; i++) {
                try {
                    query(i);
                } catch (OrderException e) {
                    log.error("Order processing failed", e);
                }
                if (i % 60 == 0) log.info("Processed {} orders", i);
            }
            try {
                Object o = "text";
                Integer n = (Integer) o;
            } catch (ClassCastException e) {
                log.error("Unexpected payload type", e);
            }
            try {
                java.util.List.of(1, 2).add(3);
            } catch (UnsupportedOperationException e) {
                log.warn("Immutable list modified", e);
            }
            try {
                try (AutoCloseable c = () -> { throw new IllegalStateException("close failed"); }) {
                    throw new java.io.IOException("write failed");
                }
            } catch (Exception e) {
                log.error("Export failed:\nreason: disk full\nretry: no", e);
            }
        };
    }
}
