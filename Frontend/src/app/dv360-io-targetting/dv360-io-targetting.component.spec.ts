import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360IoTargettingComponent } from './dv360-io-targetting.component';

describe('Dv360IoTargettingComponent', () => {
  let component: Dv360IoTargettingComponent;
  let fixture: ComponentFixture<Dv360IoTargettingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360IoTargettingComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360IoTargettingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
