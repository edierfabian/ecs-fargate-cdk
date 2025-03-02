#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { EcsFargateCdkStack } from '../lib/ecs-fargate-cdk-stack';

const app = new cdk.App();

// Definir las regiones en las que se desplegará el stack
const regions = ['us-east-1', 'us-east-2', 'us-west-2'];

regions.forEach(region => {
    new EcsFargateCdkStack(app, `EcsFargateCdkStack-${region}`, {
        env: {account: process.env.CDK_DEFAULT_ACCOUNT,
            region: region}
    });
});

app.synth();