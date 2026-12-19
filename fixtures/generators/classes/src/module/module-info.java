module demo.fixture {
    requires transitive java.logging;

    exports demo;
    exports demo.spi;

    opens demo.internal to java.logging;

    uses demo.spi.Greeter;

    provides demo.spi.Greeter with demo.internal.DefaultGreeter;
}
