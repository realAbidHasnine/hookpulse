import { defineBackend } from '@aws-amplify/backend';
import { Aspects, IAspect } from 'aws-cdk-lib';
import { CfnFunction } from 'aws-cdk-lib/aws-lambda';
import { IConstruct } from 'constructs';
import { auth } from './auth/resource';
import { data } from './data/resource';

/**
 * @see https://docs.amplify.aws/react/build-a-backend/ to add storage, functions, and more
 */
const backend = defineBackend({
  auth,
  data,
});

class CapLambdaMemory implements IAspect {
  public visit(node: IConstruct): void {
    if (node instanceof CfnFunction) {
      if (node.memorySize && node.memorySize > 512) {
        node.memorySize = 512;
      }
    }
  }
}

Aspects.of(backend.stack).add(new CapLambdaMemory());