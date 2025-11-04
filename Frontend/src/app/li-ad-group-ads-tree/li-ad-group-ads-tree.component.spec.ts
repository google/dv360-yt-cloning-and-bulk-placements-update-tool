import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LiAdGroupAdsTreeComponent } from './li-ad-group-ads-tree.component';

describe('LiAdGroupAdsTreeComponent', () => {
  let component: LiAdGroupAdsTreeComponent;
  let fixture: ComponentFixture<LiAdGroupAdsTreeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LiAdGroupAdsTreeComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(LiAdGroupAdsTreeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
