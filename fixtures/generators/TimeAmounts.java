import java.time.Duration;
import java.time.Period;

class TimeAmounts {
    public static void main(String[] args) {
        String[] durations = {
            "PT0S", "PT1H30M", "P1DT2H", "P2D", "PT90S", "PT0.5S", "PT0,5S",
            "PT1.000000001S", "PT0.000000001S", "-PT0.000000001S",
            "-PT1H30M", "-P1DT2H", "PT-1H-30M-0.5S", "PT-1M59.999999999S",
            "PT-1H30M", "P-1DT25H", "PT-1.000000001S", "PT1.S",
            "PT9223372036854775807.999999999S", "PT-9223372036854775808S"
        };
        for (String input : durations) {
            System.out.printf("duration\t%s\t%s%n", input, Duration.parse(input).toString());
        }

        String[] periods = {"P1Y2M", "P1W2D", "P14M", "-P1Y2M3D", "P1Y-2M3D", "P0D"};
        for (String input : periods) {
            System.out.printf("period\t%s\t%s%n", input, Period.parse(input).toString());
        }
    }
}
