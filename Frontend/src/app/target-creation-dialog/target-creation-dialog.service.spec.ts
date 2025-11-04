import { TestBed } from '@angular/core/testing';

import { TargetCreationDialogService } from './target-creation-dialog.service';

describe('TargetCreationDialogService', () => {
  let service: TargetCreationDialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TargetCreationDialogService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
