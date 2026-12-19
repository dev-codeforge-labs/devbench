import java.io.*;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;

// Run from the repository root with: java fixtures/generators/spring-config/Reference.java
class Reference {
    static String quote(String text) {
        var result = new StringBuilder("\"");
        for (char c : text.toCharArray()) {
            if (c == '"' || c == '\\') result.append('\\').append(c);
            else if (c < 32 || Character.isSurrogate(c)) result.append(String.format("\\u%04x", (int)c));
            else result.append(c);
        }
        return result.append('"').toString();
    }

    public static void main(String[] args) throws IOException {
        var input = "# ignored\\\r\n!ignored\nsimple=value\rcolon : value  \n"
            + "white\t space\nempty\n=empty key\nescaped\\ key\\=x\\:y=\\ leading\n"
            + "multi=one\\\r\n \t two\\\n  #three\nslashes=end\\\\\n"
            + "\\#key=\\t\\r\\n\\f\\z\\u263a\nrepeated=first\nrepeated=last\n"
            + "pair=\\uD83D\\uDE80\ntrailing=backslash\\";
        var properties = new Properties();
        properties.load(new StringReader(input));
        var entries = new StringJoiner(",\n");
        for (String key : new TreeSet<>(properties.stringPropertyNames()))
            entries.add("    " + quote(key) + ": " + quote(properties.getProperty(key)));
        var dir = Files.createDirectories(Path.of("fixtures/spring-config"));
        Files.writeString(dir.resolve("reference.json"), "{\n  \"input\": " + quote(input)
            + ",\n  \"expected\": {\n" + entries + "\n  }\n}\n");
        Files.writeString(dir.resolve("reference.json.meta.json"), "{\n  \"tool\": \"java.util.Properties.load(Reader)\",\n"
            + "  \"toolVersion\": " + quote(System.getProperty("java.version")) + ",\n"
            + "  \"command\": \"java fixtures/generators/spring-config/Reference.java\",\n"
            + "  \"producedAt\": " + quote(Instant.now().toString()) + ",\n  \"synthetic\": false\n}\n");
    }
}
