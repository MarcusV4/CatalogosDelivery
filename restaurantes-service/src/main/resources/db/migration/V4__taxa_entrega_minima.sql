-- Taxa de entrega mínima de R$ 5,00 (#130), o frete fixo da Logística (Equipe 4).
-- A entrega grátis deixa de existir e todas as taxas já gravadas passam a 500 centavos;
-- depois, cada loja pode definir um valor maior pelo painel.
--
-- Bancos novos: a tabela ainda não existe quando o Flyway roda (o Hibernate a cria
-- depois), então não há nada a fazer.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'public' AND table_name = 'restaurante'
                     AND column_name = 'taxa_entrega') THEN
        RETURN;
    END IF;

    UPDATE public.restaurante SET taxa_entrega = 500;
END $$;
