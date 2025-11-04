import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360DeviceComponent } from './dv360-device.component';

describe('Dv360DeviceComponent', () => {
  let component: Dv360DeviceComponent;
  let fixture: ComponentFixture<Dv360DeviceComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360DeviceComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360DeviceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
