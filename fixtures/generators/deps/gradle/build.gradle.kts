plugins {
    java
}

repositories {
    mavenCentral()
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-json:3.2.5")
    implementation("com.fasterxml.jackson.core:jackson-core:2.13.5")
    implementation("com.google.inject:guice:5.1.0")
    implementation("com.google.guava:guava:30.1.1-jre")
}
