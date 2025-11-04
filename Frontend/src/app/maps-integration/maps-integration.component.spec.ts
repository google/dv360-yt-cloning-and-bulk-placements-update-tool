import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MapsIntegrationComponent } from './maps-integration.component';

describe('MapsIntegrationComponent', () => {
  let component: MapsIntegrationComponent;
  let fixture: ComponentFixture<MapsIntegrationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapsIntegrationComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(MapsIntegrationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
