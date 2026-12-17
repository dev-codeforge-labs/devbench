public class JavaEscapeReference {
  static final String BASIC = "quote: \\\" slash: \\\\ line\\n emoji: \\ud83d\\ude80";
  static final String BLOCK = """
      alpha
      beta  
      omega
      """;
  public static void main(String[] args) {
    System.out.println("BASIC=" + BASIC);
    System.out.println("BLOCK=" + BLOCK.replace("\\n", "<LF>").replace(" ", "·"));
  }
}
