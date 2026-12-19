package demo;

import java.util.List;

public record Pair<K extends Comparable<K>, V>(K key, List<V> values) {}
