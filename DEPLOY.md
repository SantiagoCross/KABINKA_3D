# Развёртывание KABINKA 3D

## Требования
- VPS Linux с Docker Engine и Docker Compose plugin.
- DNS A-запись `3d.kabinki.uz` на IP сервера.
- Рекомендуемый минимум: 2 vCPU, 4 GB RAM, 20 GB SSD (зависит от размера моделей).

## Запуск
```bash
git clone https://github.com/SantiagoCross/KABINKA_3D.git
cd KABINKA_3D
docker compose up -d --build
```
Приложение слушает порт 3000. Поставьте reverse proxy (Nginx/Caddy) с HTTPS перед ним и направьте `3d.kabinki.uz` на `127.0.0.1:3000`.

## Хранилище
Проекты хранятся в Docker volume `kabinka_projects`. Сделайте регулярные резервные копии:
```bash
docker run --rm -v kabinka_3d_kabinka_projects:/data -v "$PWD:/backup" alpine tar czf /backup/kabinka-projects-backup.tgz -C /data .
``

## Важно
B3D-конвертер собирается из MIT-проекта dowel-craft при сборке контейнера. Он находится в ранней альфа-версии: проверяйте результаты на копиях исходных моделей и сверяйте геометрию/спецификацию с БАЗИС до производственного использования. Сервис сейчас не реализует пользовательские аккаунты, разграничение доступа и автоматическое удаление старых загрузок; не загружайте конфиденциальные клиентские модели на публичный сервер до настройки этих мер.
