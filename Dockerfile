FROM node:20-alpine

WORKDIR /app

# העתקת קבצי החבילות והתקנתן

COPY package*.json ./
COPY prisma ./prisma/
COPY prisma7.config.ts ./

RUN npm install
RUN npx prisma generate

# העתקת שאר קבצי הפרויקט
COPY . .

EXPOSE 3000

CMD ["npm", "start"]