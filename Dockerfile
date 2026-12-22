FROM node:24-alpine
WORKDIR /app
COPY package.json THIRD-PARTY-LICENSES.md ./
COPY server/ ./server/
COPY data-source/ ./data-source/
COPY dist/ ./dist/
RUN mkdir -p /app/data && chown node:node /app/data
ENV NODE_ENV=production
ENV DATA_DIR=/app/data
ENV PORT=8080
USER node
EXPOSE 8080
CMD ["node", "server/index.ts"]
