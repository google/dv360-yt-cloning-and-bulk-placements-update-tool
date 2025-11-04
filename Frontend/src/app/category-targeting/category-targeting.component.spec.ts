import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CategoryTargetingComponent } from './category-targeting.component';

describe('CategoryTargetingComponent', () => {
  let component: CategoryTargetingComponent;
  let fixture: ComponentFixture<CategoryTargetingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CategoryTargetingComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(CategoryTargetingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
