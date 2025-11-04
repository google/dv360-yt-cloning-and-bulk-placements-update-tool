import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360NewCampaignComponent } from './dv360-new-campaign.component';

describe('Dv360NewCampaignComponent', () => {
  let component: Dv360NewCampaignComponent;
  let fixture: ComponentFixture<Dv360NewCampaignComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360NewCampaignComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360NewCampaignComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
