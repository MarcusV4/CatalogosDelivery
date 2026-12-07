# syntax=docker/dockerfile:1
# Imagem única para os serviços do Catálogo. O serviço é escolhido pelo build arg SERVICE:
#   restaurantes-service | cardapio-service | busca-service | checkout-mock-service
FROM maven:3.9-eclipse-temurin-21 AS build
ARG SERVICE
WORKDIR /build

COPY pom.xml .
COPY catalogo-common/pom.xml catalogo-common/
COPY restaurantes-service/pom.xml restaurantes-service/
COPY cardapio-service/pom.xml cardapio-service/
COPY busca-service/pom.xml busca-service/
COPY checkout-mock-service/pom.xml checkout-mock-service/
COPY catalogo-common/src catalogo-common/src
COPY ${SERVICE}/src ${SERVICE}/src

RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -q -pl ${SERVICE} -am -Dmaven.test.skip=true package \
    && cp ${SERVICE}/target/${SERVICE}.jar /app.jar

FROM eclipse-temurin:21-jre-noble

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app.jar app.jar

# No Render gratuito (fração de CPU), a subida é o gargalo do cold start (issue #95).
# TieredStopAtLevel=1 usa só o compilador rápido (C1): sobe e "aquece" mais rápido, com pico de
# desempenho menor, que não faz falta aqui. Para trocar, defina JAVA_OPTS no ambiente.
ENV JAVA_OPTS="-XX:TieredStopAtLevel=1"

USER 10001:10001
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
