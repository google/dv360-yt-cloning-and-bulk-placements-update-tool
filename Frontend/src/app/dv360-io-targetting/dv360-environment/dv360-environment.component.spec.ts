import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360EnvironmentComponent } from './dv360-environment.component';

describe('Dv360EnvironmentComponent', () => {
  let component: Dv360EnvironmentComponent;
  let fixture: ComponentFixture<Dv360EnvironmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360EnvironmentComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360EnvironmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
