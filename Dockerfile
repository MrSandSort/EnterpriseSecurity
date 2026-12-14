FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html requests.html help.html styles.css app.js /usr/share/nginx/html/
COPY assets/campus-courtyard.webp /usr/share/nginx/html/assets/
