import { TestBed } from '@angular/core/testing';

import { Dv360CloneIoService } from './dv360-clone-io.service';

describe('Dv360CloneIoService', () => {
  let service: Dv360CloneIoService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Dv360CloneIoService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
