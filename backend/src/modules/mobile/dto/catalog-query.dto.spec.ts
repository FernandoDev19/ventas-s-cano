import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CatalogQueryDto } from './catalog-query.dto.js';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('CatalogQueryDto', () => {
  it('accepts a valid UUID', async () => {
    const dto = plainToInstance(CatalogQueryDto, { category_id: VALID_UUID });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts an empty query', async () => {
    const dto = plainToInstance(CatalogQueryDto, {});

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid UUID', async () => {
    const dto = plainToInstance(CatalogQueryDto, { category_id: 'not-a-uuid' });

    expect(await validate(dto)).toHaveLength(1);
  });
});