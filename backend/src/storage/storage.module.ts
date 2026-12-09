import { Global, Module } from '@nestjs/common';
import { JsonStorageProvider } from './json/json-storage.provider';
import { MongoStorageProvider } from './mongodb/mongo-storage.provider';
import { STORAGE_PROVIDER } from './storage.interface';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useFactory: () => {
        const storageType = (process.env.STORAGE_TYPE || 'json').toLowerCase();
        if (storageType === 'mongodb') {
          return new MongoStorageProvider(process.env.MONGODB_URI);
        }
        return new JsonStorageProvider(process.env.JSON_STORAGE_DIR);
      },
    },
  ],
  exports: [STORAGE_PROVIDER],
})
export class StorageModule {}
