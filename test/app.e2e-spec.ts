import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { closeTestDb, resetAndSeedTestData } from './test-db';

describe('SaaS Backend E2E', () => {
  let app: INestApplication;
  let tokenForUser1: string;
  let tokenForUser4: string;
  let companyAId: string;
  let companyBId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(async () => {
    const seed = await resetAndSeedTestData();
    companyAId = seed.companies.companyA.id;
    companyBId = seed.companies.companyB.id;

    const loginUser1 = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'user1@example.com', password: 'Password123' });
    tokenForUser1 = loginUser1.body.accessToken;

    const loginUser4 = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'user4@example.com', password: 'Password123' });
    tokenForUser4 = loginUser4.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
    await closeTestDb();
  });

  it('should return access and refresh tokens on login and refresh', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'user1@example.com', password: 'Password123' })
      .expect(201);

    expect(loginResponse.body.accessToken).toBeDefined();
    expect(loginResponse.body.refreshToken).toBeDefined();

    const refreshResponse = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: loginResponse.body.refreshToken })
      .expect(201);

    expect(refreshResponse.body.accessToken).toBeDefined();
    expect(refreshResponse.body.refreshToken).toBeDefined();
  });

  it('should return 401 when no auth header is provided on a protected route', async () => {
    await request(app.getHttpServer()).get('/companies').expect(401);
  });

  it('should return 403 when authenticated user is not a company member (dashboard)', async () => {
    await request(app.getHttpServer())
      .get(`/companies/${companyBId}/dashboard`)
      .set('Authorization', `Bearer ${tokenForUser4}`)
      .expect(403);
  });

  it('should return 403 when non-member tries to create a transaction', async () => {
    await request(app.getHttpServer())
      .post(`/companies/${companyAId}/transactions`)
      .set('Authorization', `Bearer ${tokenForUser4}`)
      .send({
        type: 'REVENUE',
        amount: 100,
        description: 'should not be allowed',
        occurredAt: new Date().toISOString(),
      })
      .expect(403);
  });

  it('should let a user create a company and list it back', async () => {
    const createResponse = await request(app.getHttpServer())
      .post('/companies')
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .send({ name: 'Brand New Co' })
      .expect(201);

    expect(createResponse.body.id).toBeDefined();
    expect(createResponse.body.name).toBe('Brand New Co');

    const listResponse = await request(app.getHttpServer())
      .get('/companies')
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .expect(200);

    expect(
      listResponse.body.some((c: { name: string }) => c.name === 'Brand New Co'),
    ).toBe(true);
  });

  it('should reject transaction with invalid type (DTO enum validation)', async () => {
    await request(app.getHttpServer())
      .post(`/companies/${companyAId}/transactions`)
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .send({
        type: 'INVALID_TYPE',
        amount: 100,
        description: 'bad',
        occurredAt: new Date().toISOString(),
      })
      .expect(400);
  });

  it('should reject signup with malformed email (DTO format validation)', async () => {
    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'not-an-email', password: 'Password123' })
      .expect(400);
  });

  it('should reject signup with missing password (DTO required field validation)', async () => {
    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ email: 'someone@example.com' })
      .expect(400);
  });

  it('should reject create-company body with extra unknown field (DTO whitelist)', async () => {
    await request(app.getHttpServer())
      .post('/companies')
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .send({ name: 'Extra Co', isAdmin: true })
      .expect(400);
  });

  it('should reject transaction with negative amount (DTO numeric rule)', async () => {
    await request(app.getHttpServer())
      .post(`/companies/${companyAId}/transactions`)
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .send({
        type: 'REVENUE',
        amount: -10,
        description: 'negative',
        occurredAt: new Date().toISOString(),
      })
      .expect(400);
  });

  it('should create and retrieve transactions for company member only', async () => {
    await request(app.getHttpServer())
      .post(`/companies/${companyAId}/transactions`)
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .send({
        type: 'REVENUE',
        amount: 321.5,
        description: 'E2E revenue',
        occurredAt: new Date().toISOString(),
      })
      .expect(201);

    const listResponse = await request(app.getHttpServer())
      .get(`/companies/${companyAId}/transactions`)
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .expect(200);

    expect(Array.isArray(listResponse.body)).toBe(true);
    expect(
      listResponse.body.some(
        (x: { description?: string }) => x.description === 'E2E revenue',
      ),
    ).toBe(true);
  });

  it('should return dashboard totals for company member', async () => {
    const response = await request(app.getHttpServer())
      .get(`/companies/${companyAId}/dashboard`)
      .set('Authorization', `Bearer ${tokenForUser1}`)
      .expect(200);

    expect(response.body).toEqual({
      totalRevenue: 4150,
      totalExpenses: 1475,
    });
  });
});
