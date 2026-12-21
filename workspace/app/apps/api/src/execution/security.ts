// Compatibility entry point for execution hosts. Domain rules and host I/O live in their own layers.
export {identifier,isId} from '../domain/identifiers';
export {noSecrets} from '../domain/execution-input-validation';
export {isReservedExecutionPath} from '../domain/execution-resource-policy';
export {safePath,readResource} from '../infrastructure/execution-resource-files';
export {containsSecretText,redactContext,redact,redactFileChanges,scrub} from '../adapters/execution-secret-redaction';
