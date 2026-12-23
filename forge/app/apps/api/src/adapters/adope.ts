import { BadRequestException, HttpException, NotFoundException } from '@nestjs/common';
import { InvalidInput } from '../domain/adope';
import { MissingRecord } from '../application/adope';
export async function apiResult<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof InvalidInput || error instanceof MissingRecord)
      throw new HttpException({ message: error.message }, error instanceof InvalidInput ? 400 : 404);
    throw error;
  }
}
export async function publicResult<T>(operation: () => Promise<T>) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof MissingRecord) throw new NotFoundException(error.message);
    throw error;
  }
}
export function siteList<T>(operation: () => T) {
  try {
    return operation();
  } catch (error) {
    if (error instanceof InvalidInput) throw new BadRequestException(error.message);
    throw error;
  }
}
