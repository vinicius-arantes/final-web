import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Home } from './home';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let http: HttpTestingController;

  const status = () =>
    (fixture.nativeElement as HTMLElement).querySelector('[data-testid="api-status"]')?.textContent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Home);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('mostra os endpoints quando a API responde', async () => {
    http.expectOne('/api/').flush({ alunos: 'x', tccs: 'y' });
    await fixture.whenStable();

    expect(status()).toContain('API conectada');
    const itens = (fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="api-endpoints"] li');
    expect(Array.from(itens, (li) => li.textContent?.trim())).toEqual(['alunos', 'tccs']);
  });

  it('mostra erro quando a API falha', async () => {
    http.expectOne('/api/').flush(null, { status: 502, statusText: 'Bad Gateway' });
    await fixture.whenStable();

    expect(status()).toContain('API indisponível');
  });
});
