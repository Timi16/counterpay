import { Global, Module } from '@nestjs/common';
import { HorizonService } from './horizon.service.js';
import { RpcService } from './rpc.service.js';

@Global()
@Module({ providers: [RpcService, HorizonService], exports: [RpcService, HorizonService] })
export class StellarModule {}
