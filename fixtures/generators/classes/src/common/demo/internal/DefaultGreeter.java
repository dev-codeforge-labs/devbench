package demo.internal;

import demo.spi.Greeter;

public final class DefaultGreeter implements Greeter {
    @Override
    public String greet(String name) {
        return "Hello, " + name;
    }
}
