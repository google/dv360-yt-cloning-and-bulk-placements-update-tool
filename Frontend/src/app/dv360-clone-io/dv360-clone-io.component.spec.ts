import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360CloneIoComponent } from './dv360-clone-io.component';

describe('Dv360CloneIoComponent', () => {
  let component: Dv360CloneIoComponent;
  let fixture: ComponentFixture<Dv360CloneIoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360CloneIoComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360CloneIoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
