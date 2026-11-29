# Serviços locais do Orbita Control

O Control é executado em dois serviços de usuário, registrados no catálogo administrativo como `native-control-api.service` e `native-control-web.service`. A API e o Web escutam apenas em `127.0.0.1`, nas portas 4013 e 3013, e usam o banco isolado `orbit_control`.

Para instalar os arquivos versionados na conta local:

```sh
install -Dm644 products/control/deploy/systemd/native-control-api.service ~/.config/systemd/user/native-control-api.service
install -Dm644 products/control/deploy/systemd/native-control-web.service ~/.config/systemd/user/native-control-web.service
systemctl --user daemon-reload
systemctl --user enable --now native-control-api.service native-control-web.service
```

`products/control/.env` fornece as credenciais privadas e deve permanecer fora do Git, com permissão restrita. A chave `ORBIT_ENVIRONMENT_CONTROL_SECRET` precisa ser a mesma no Control e na configuração autenticada do serviço Workspace. HTTP só é aceito para chamadas de loopback quando `ORBIT_ENVIRONMENT_CONTROL_ALLOW_LOOPBACK_HTTP=1`; outros destinos precisam usar HTTPS.
