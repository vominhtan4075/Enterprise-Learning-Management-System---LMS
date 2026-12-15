import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ALLOW_API_KEY = 'allowApiKey';
export const AllowApiKey = () => SetMetadata(ALLOW_API_KEY, true);

