# Anotações

Plugin filho de `notebooks`, criado para nomear a experiência de Cadernos como **Anotações** na Gastro Oceânica.

Este plugin não cria rotas, permissões, armazenamento ou comportamento próprios. A interface continua usando os endpoints, permissões e dados existentes de `notebooks`; o plugin pai permanece independente do Cofre.

O bootstrap registra `annotationsPlugin` depois de `notebooksPlugin`. A dependência explícita impede que a extensão apareça sem o recurso pai.
