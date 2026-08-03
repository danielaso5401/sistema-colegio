import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditarCursos } from './editar-cursos';

describe('EditarCursos', () => {
  let component: EditarCursos;
  let fixture: ComponentFixture<EditarCursos>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditarCursos],
    }).compileComponents();

    fixture = TestBed.createComponent(EditarCursos);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
