import { TestBed } from '@angular/core/testing';

import { DetailsEditFormService } from './details-edit-form.service';

describe('DetailsEditFormService', () => {
  let service: DetailsEditFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DetailsEditFormService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
