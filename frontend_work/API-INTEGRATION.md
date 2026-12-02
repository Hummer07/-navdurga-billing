# Frontend API integration

The Angular app now calls the Spring Boot API in `navdurga-api`.

## Local development
1. Start PostgreSQL and the backend as described in the backend README.
2. Run the Angular app with `npm start`.
3. The development API base URL is `http://localhost:8080/api` in `src/environments/environment.ts`.

The backend CORS default allows `http://localhost:4200`.

## Production
`src/environments/environment.prod.ts` uses `/api`, so deploy the frontend behind a reverse proxy that forwards `/api/**` to the Spring Boot server, or change `apiBaseUrl` to the public backend URL before building.

The backend README notes that login is not implemented. Do not expose this API publicly until authentication and appropriate network restrictions are added.
