import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EliminarCursos } from './eliminar-cursos';

describe('EliminarCursos', () => {
  let component: EliminarCursos;
  let fixture: ComponentFixture<EliminarCursos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EliminarCursos],
    }).compileComponents();

    fixture = TestBed.createComponent(EliminarCursos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
