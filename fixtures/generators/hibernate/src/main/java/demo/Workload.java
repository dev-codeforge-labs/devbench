package demo;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import com.p6spy.engine.spy.P6DataSource;
import net.ttddyy.dsproxy.listener.logging.SLF4JQueryLoggingListener;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.h2.jdbcx.JdbcDataSource;
import org.hibernate.cfg.Configuration;
import org.slf4j.LoggerFactory;

import javax.sql.DataSource;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

public class Workload {
    public static class Author {
        public Long id;
        public String name;
        public Timestamp joined;
        public List<Book> books = new ArrayList<>();
    }

    public static class Book {
        public Long id;
        public String title;
        public Author author;
    }

    public static void main(String[] args) {
        System.setProperty("org.jboss.logging.provider", "slf4j");
        var jdbc = new JdbcDataSource();
        jdbc.setURL("jdbc:h2:mem:catalog;DB_CLOSE_DELAY=-1");
        String mode = args.length == 0 ? "hibernate" : args[0];
        DataSource source = switch (mode) {
            case "p6spy" -> new P6DataSource(jdbc);
            case "datasource-proxy" -> ProxyDataSourceBuilder.create(jdbc).name("catalog")
                .listener(new SLF4JQueryLoggingListener()).build();
            default -> jdbc;
        };
        if (!mode.equals("hibernate")) {
            for (String logger : List.of("org.hibernate.SQL", "org.hibernate.type.descriptor.sql",
                     "org.hibernate.orm.jdbc.bind")) {
                ((Logger) LoggerFactory.getLogger(logger)).setLevel(Level.OFF);
            }
        }

        var config = new Configuration().addResource("catalog.hbm.xml")
            .setProperty("hibernate.hbm2ddl.auto", "create-drop")
            .setProperty("hibernate.jdbc.batch_size", "8");
        config.getProperties().put("hibernate.connection.datasource", source);
        try (var factory = config.buildSessionFactory()) {
            try (var session = factory.openSession()) {
                var tx = session.beginTransaction();
                for (long id = 1; id <= 13; id++) {
                    var author = new Author();
                    author.id = id;
                    author.name = id == 1 ? "O'Brien" : "Author " + id;
                    author.joined = Timestamp.valueOf("2024-01-02 03:04:05");
                    session.persist(author);
                    var book = new Book();
                    book.id = id;
                    book.title = "Book " + id;
                    book.author = author;
                    session.persist(book);
                }
                tx.commit();
            }
            try (var session = factory.openSession()) {
                var tx = session.beginTransaction();
                session.createQuery("select b from " + Book.class.getName() + " b join fetch b.author a where a.name = :name", Book.class)
                    .setParameter("name", "O'Brien").list();
                var authors = session.createQuery("from " + Author.class.getName() + " a order by a.id", Author.class).list();
                for (var author : authors) {
                    author.name += " updated";
                    if (author.books.size() != 1) throw new IllegalStateException("Missing book");
                }
                tx.commit();
            }
        }
    }
}
