import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { ReconciliationService } from '../modules/reconciliation/reconciliation.service.js';
import { RpcService } from '../stellar/rpc.service.js';
import { WrongNetworkError } from '../stellar/types.js';
import { DiagnosticsService } from './diagnostics.service.js';
import { ExpirerService } from './expirer.service.js';
import { VerifierService } from './verifier.service.js';
import { WatcherService } from './watcher.service.js';

const MAX_BACKOFF_MS = 60_000;

/** Runs each job in its own loop. A job never overlaps itself. */
@Injectable()
export class JobRunner implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(JobRunner.name);
  private readonly stop = new AbortController();
  private loops: Promise<void>[] = [];

  constructor(
    private readonly rpc: RpcService,
    private readonly watcher: WatcherService,
    private readonly verifier: VerifierService,
    private readonly expirer: ExpirerService,
    private readonly diagnostics: DiagnosticsService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.confirmNetwork();
    if (this.stop.signal.aborted) return;
    this.loops = [
      this.loop('watcher', 2_000, () => this.watcher.tick()),
      this.loop('verifier', 1_000, () => this.verifier.tick()),
      this.loop('expirer', 5_000, () => this.expirer.tick()),
      this.loop('diagnostics', 10_000, () => this.diagnostics.tick()),
      this.loop('reconciler', 3_600_000, () => this.reconciliation.runDue()),
    ];
    this.logger.log('Worker started');
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stop.abort();
    await Promise.all(this.loops);
  }

  /** Refuses the wrong network, but waits out an RPC that cannot be reached. */
  private async confirmNetwork(): Promise<void> {
    for (let failures = 1; !this.stop.signal.aborted; failures++) {
      try {
        return await this.rpc.assertNetwork();
      } catch (error) {
        if (error instanceof WrongNetworkError) throw error;
        this.logger.error(`RPC is unreachable (${failures}): ${String(error)}`);
        await this.sleep(Math.min(1000 * 2 ** Math.min(failures, 6), MAX_BACKOFF_MS));
      }
    }
  }

  private async loop(name: string, everyMs: number, job: () => Promise<unknown>): Promise<void> {
    let failures = 0;
    while (!this.stop.signal.aborted) {
      try {
        await job();
        failures = 0;
      } catch (error) {
        failures++;
        this.logger.error(`${name} failed (${failures}): ${String(error)}`);
      }
      const backoff = Math.min(1000 * 2 ** Math.min(failures, 6), MAX_BACKOFF_MS);
      await this.sleep(failures ? backoff : everyMs);
    }
  }

  private sleep(ms: number): Promise<void> {
    if (this.stop.signal.aborted) return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        this.stop.signal.removeEventListener('abort', finish);
        resolve();
      };
      const timer = setTimeout(finish, ms);
      this.stop.signal.addEventListener('abort', finish);
    });
  }
}
