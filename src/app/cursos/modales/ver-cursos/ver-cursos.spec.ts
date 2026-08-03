import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VerCursos } from './ver-cursos';

describe('VerCursos', () => {
  let component: VerCursos;
  let fixture: ComponentFixture<VerCursos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VerCursos],
    }).compileComponents();

    fixture = TestBed.createComponent(VerCursos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
