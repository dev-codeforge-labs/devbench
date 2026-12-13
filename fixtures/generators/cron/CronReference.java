import java.net.URI;
import java.nio.file.Path;
import java.time.*;
import java.util.*;

class CronReference {
    private static final String[] SPRING = {
        "@yearly", "@monthly", "@weekly", "@daily", "@midnight", "@hourly",
        "*/13 * * * * *", "5,17 0/19 7-20 * JAN,MAR MON-FRI",
        "0 0 0 13 * FRI", "0 5 4 29 FEB *", "0 30 2 * * *", "0 15 8 L * *",
        "0 0 12 L-3 * ?", "0 30 16 LW * *", "0 0 9 1W * *", "0 0 9 15W * *",
        "0 0 18 ? * FRIL", "0 0 0 * * SUN#3", "0 30 12 * * 7", "0 0 12 1,15 * MON",
        "0 0 8 ? * MON-SUN", "0 0 8 1,L * *", "0 0 0 31W * *",
        "0 0 * * * *", "0 */15 1-3 * * *", "0 0 9-17/2 * * MON-FRI", "30 45 23 L-1 * *",
        "0 0 12 ? * 0", "0 0 0 * * SUN-TUE", "0 0 0 * * FRI-SUN", "0 0 6 * * 0L",
        "0 0 0 * * 0#2", "0 0 0 * * */2", "0 0 0 1/10 * *", "0 0 12 * 2-11/3 *",
        "0 0/30 0-4 27 10 *", "0 0/30 1-3 31 3 *", "0 0 0 1W,15 * *", "0 0 0 * * MON#1,FRI",
        "0 0 6 L-10 * *", "15 10 * * * MON/2"
    };
    private static final String[] QUARTZ = {
        "0/13 * * * * ?", "5,17 0/19 7-20 ? JAN,MAR MON-FRI", "0 0 0 13 * ?",
        "0 5 4 29 FEB ?", "0 30 2 * * ?", "0 15 8 L * ?", "0 0 12 L-3 * ?",
        "0 30 16 LW * ?", "0 0 9 1W * ?", "0 0 9 15W * ?", "0 0 18 ? * 6L",
        "0 0 0 ? * SUN#3", "0 30 12 ? * 7", "0 0 12 1,15 * ?", "0 15 6 ? * 1",
        "0 0 0 1 JAN ? 2025-2027", "0 10 8 ? * MON#5", "0 0 0 ? * L",
        "0 0 23-2 * * ?", "0 5 4 ? OCT-MAR FRI", "0 0 12 ? * SUN-SAT", "0 0 0 31W * ?",
        "0 0 * * * ?", "0 */15 1-3 * * ?", "0 0 9-17/2 ? * MON-FRI", "30 45 23 L-1 * ?",
        "0 0 0 L-3W * ?", "0 0 0 ? * SAT-MON", "0 0 0 10-5 * ?", "0 0 0 ? NOV-FEB SUN",
        "0 0 6 ? * 7L", "0 0 0 ? * 6#4", "0 0 0 1/10 * ?", "0 0 12 ? JAN-DEC/3 MON",
        "0 0/30 0-4 27 10 ?", "0 0/30 1-3 31 3 ?", "0 0 0 1W,15 * ?", "0 0 0 ? * MON-FRI/2",
        "0 0 0 1 1 ? 2024/2", "0 0 0 29 2 ? 2024-2040/4", "0 0 0 ? * MON/2",
        "0 0 0 1 JAN-DEC/5 ?"
    };

    public static void main(String[] args) throws Exception {
        boolean spring = args[0].equals("spring");
        Class<?> engine = spring ? org.springframework.scheduling.support.CronExpression.class
                                  : org.quartz.CronExpression.class;
        URI jar = engine.getProtectionDomain().getCodeSource().getLocation().toURI();
        System.err.println(Path.of(jar).getFileName());
        for (String expression : spring ? SPRING : QUARTZ) {
            for (String zone : List.of("UTC", "Europe/Madrid")) {
                Instant from = expression.contains("31W") ? Instant.parse("2024-02-01T00:00:00Z")
                        : Instant.parse("2024-03-29T01:29:59Z");
                capture(spring, expression, zone, from);
            }
        }
        capture(spring, spring ? "0 30 2 * * *" : "0 30 2 * * ?",
                "Europe/Madrid", Instant.parse("2024-10-25T00:29:59Z"));
    }

    private static void capture(boolean spring, String expression, String zone, Instant from)
            throws Exception {
        var row = new StringJoiner("\t").add(expression).add(zone).add(from.toString());
        if (spring) {
            var cron = org.springframework.scheduling.support.CronExpression.parse(expression);
            var cursor = from.atZone(ZoneId.of(zone));
            for (int i = 0; i < 5; i++) {
                cursor = cron.next(cursor);
                if (cursor == null) break;
                row.add(cursor.toInstant().toString());
            }
        } else {
            var cron = new org.quartz.CronExpression(expression);
            cron.setTimeZone(TimeZone.getTimeZone(ZoneId.of(zone)));
            var cursor = Date.from(from);
            for (int i = 0; i < 5; i++) {
                cursor = cron.getNextValidTimeAfter(cursor);
                if (cursor == null) break;
                row.add(cursor.toInstant().toString());
            }
        }
        System.out.println(row);
    }
}
